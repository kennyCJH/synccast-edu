import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import JSZip from 'jszip';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const execFileAsync = promisify(execFile);

export function getUploadDir(): string {
  const dir = process.env.UPLOAD_DIR || path.join(process.cwd(), 'data', 'uploads');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export async function findLibreOfficeBinary(): Promise<string | null> {
  const candidates: string[] = [];

  if (process.env.LIBREOFFICE_PATH) {
    candidates.push(process.env.LIBREOFFICE_PATH);
  }

  if (process.platform === 'win32') {
    candidates.push(
      'C:\\Program Files\\LibreOffice\\program\\soffice.exe',
      'C:\\Program Files (x86)\\LibreOffice\\program\\soffice.exe',
      'soffice.exe',
      'soffice',
    );
  } else if (process.platform === 'darwin') {
    candidates.push(
      '/Applications/LibreOffice.app/Contents/MacOS/soffice',
      '/usr/local/bin/soffice',
      'soffice',
    );
  } else {
    candidates.push('/usr/bin/soffice', '/usr/bin/libreoffice', 'soffice', 'libreoffice');
  }

  for (const bin of candidates) {
    if (path.isAbsolute(bin)) {
      if (fs.existsSync(bin)) return bin;
      continue;
    }
    try {
      await execFileAsync(bin, ['--version'], { timeout: 5000 });
      return bin;
    } catch {
      // Try next candidate
    }
  }

  return null;
}

export async function convertPresentationToPdf(
  inputPath: string,
  outDir: string,
): Promise<string> {
  const soffice = await findLibreOfficeBinary();
  if (!soffice) {
    throw new Error(
      '本機環境尚未安裝 LibreOffice (soffice)，無法直接轉換 .ppt / .pptx 檔案。請安裝 LibreOffice、使用內附 Docker 容器啟動，或先將簡報匯出為 .pdf 後上傳。',
    );
  }

  fs.mkdirSync(outDir, { recursive: true });

  // Use an isolated user profile directory per conversion so parallel conversions don't lock each other
  const profileDir = path.join(outDir, `.lo_profile_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const profileUri =
    process.platform === 'win32'
      ? `file:///${profileDir.replace(/\\/g, '/')}`
      : `file://${profileDir}`;

  try {
    await execFileAsync(
      soffice,
      [
        `-env:UserInstallation=${profileUri}`,
        '--headless',
        '--nologo',
        '--nofirststartwizard',
        '--convert-to',
        'pdf',
        '--outdir',
        outDir,
        inputPath,
      ],
      { timeout: 120_000 },
    );

    const parsed = path.parse(inputPath);
    const expectedPdf = path.join(outDir, `${parsed.name}.pdf`);
    if (!fs.existsSync(expectedPdf)) {
      throw new Error('LibreOffice 轉檔完成但未找到輸出的 PDF 檔案，請確認簡報檔案是否受密碼保護或毀損。');
    }
    return expectedPdf;
  } finally {
    try {
      fs.rmSync(profileDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
  }
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function extractTextFromNotesXml(xml: string): string {
  const paragraphs: string[] = [];
  const pMatches = xml.match(/<a:p\b[^>]*>[\s\S]*?<\/a:p>/g) ?? [];
  for (const p of pMatches) {
    // Skip slide number field placeholders
    if (/<a:fld\b[^>]*type="slidenum"/.test(p)) continue;
    const texts = [...p.matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)].map((m) => decodeXmlEntities(m[1]));
    const line = texts.join('').trim();
    if (line) paragraphs.push(line);
  }
  return paragraphs.join('\n').trim();
}

export async function extractPptxSpeakerNotes(buffer: Buffer): Promise<Record<string, string>> {
  const notes: Record<string, string> = {};
  try {
    const zip = await JSZip.loadAsync(buffer);
    const slideRelFiles = Object.keys(zip.files).filter((name) =>
      /^ppt\/slides\/_rels\/slide(\d+)\.xml\.rels$/.test(name),
    );

    for (const relPath of slideRelFiles) {
      const match = relPath.match(/slide(\d+)\.xml\.rels$/);
      if (!match) continue;
      const slideNum = match[1];
      const relXml = await zip.files[relPath].async('string');
      const noteTargetMatch = relXml.match(/Target="\.\.\/notesSlides\/(notesSlide\d+\.xml)"/);
      if (!noteTargetMatch) continue;
      const notePath = `ppt/notesSlides/${noteTargetMatch[1]}`;
      const noteFile = zip.files[notePath];
      if (!noteFile) continue;
      const noteXml = await noteFile.async('string');
      const text = extractTextFromNotesXml(noteXml);
      if (text) {
        notes[slideNum] = text;
      }
    }
  } catch {
    // Best-effort extraction; never block upload
  }
  return notes;
}

export async function countPdfPages(pdfBuffer: Buffer): Promise<number> {
  try {
    const doc = await PDFDocument.load(pdfBuffer, { ignoreEncryption: true });
    return Math.max(1, doc.getPageCount());
  } catch {
    return 1;
  }
}

export async function createDemoPdfBuffer(): Promise<{
  buffer: Buffer;
  totalPages: number;
  speakerNotes: Record<string, string>;
}> {
  const pdfDoc = await PDFDocument.create();
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const W = 960;
  const H = 540;

  const slides: Array<{
    badge: string;
    title: string;
    subtitle: string;
    bullets: string[];
    accent: [number, number, number];
    bg: [number, number, number];
    dark?: boolean;
  }> = [
    {
      badge: 'SYNCCAST EDU  |  INTERACTIVE CLASSROOM',
      title: 'Multi-Device Real-Time Presentation',
      subtitle: 'Zero-latency slide sync, laser pointer, live ink & instant classroom engagement',
      bullets: [
        'Scan QR Code to join on phone, tablet, or classroom smartboard',
        'Sub-100ms slide synchronization across all connected screens',
        'Built for principals, teachers, workshops & hybrid lectures',
      ],
      accent: [0.15, 0.39, 0.92],
      bg: [0.06, 0.09, 0.16],
      dark: true,
    },
    {
      badge: 'SLIDE 02  |  REAL-TIME LASER & INK',
      title: 'Synced Laser Pointer & Live Annotation',
      subtitle: 'Normalized (0.0 - 1.0) coordinates guarantee pixel-accurate overlays on every screen',
      bullets: [
        'Switch to Laser Mode on your phone to highlight key formulas or diagrams',
        'Draw with Red, Yellow Highlighter, or Blue ink directly on the slide',
        'One-tap Clear Ink restores a clean canvas for the next explanation',
      ],
      accent: [0.94, 0.27, 0.27],
      bg: [0.98, 0.99, 1],
    },
    {
      badge: 'SLIDE 03  |  CLASSROOM FOCUS CONTROL',
      title: 'Focus Screen & Sync Lock Mode',
      subtitle: 'Keep every student aligned with the lesson pace without distractions',
      bullets: [
        'Default Sync Lock keeps all audience screens on your active slide',
        'Enable Free-Browse anytime so learners can review previous diagrams',
        'Activate Focus Screen to gently dim devices: Eyes on the Speaker',
      ],
      accent: [0.96, 0.62, 0.04],
      bg: [0.98, 0.99, 1],
    },
    {
      badge: 'SLIDE 04  |  INSTANT QUICK POLL',
      title: 'Live Classroom Check-In (A / B / C / D)',
      subtitle: 'Try launching a Quick Poll from the Presenter toolbar right now!',
      bullets: [
        'Option A  —  Real-time Slide & Laser Synchronization',
        'Option B  —  Live Ink Annotations on Any Device',
        'Option C  —  Instant Classroom Polls & Q&A Projection',
        'Option D  —  All of the Above!',
      ],
      accent: [0.06, 0.72, 0.51],
      bg: [0.97, 1, 0.99],
    },
    {
      badge: 'SLIDE 05  |  AUDIENCE Q&A & REACTIONS',
      title: 'Floating Reactions & Projected Q&A Wall',
      subtitle: 'Empower shy students to participate with live emoji pulses and moderated questions',
      bullets: [
        'Students tap Like, Got It, or Question for instant visual feedback',
        'Questions queue silently on the Presenter Remote with unread badge',
        'Tap "Project Question" to spotlight any question on the main smartboard',
      ],
      accent: [0.49, 0.23, 0.93],
      bg: [0.98, 0.98, 1],
    },
    {
      badge: 'SLIDE 06  |  SESSION WRAP-UP',
      title: 'Thank You! Ready for Your Class',
      subtitle: 'Toggle "Allow PDF Download" in Presenter Controls to share slides instantly',
      bullets: [
        'Upload your own .PPT, .PPTX, or .PDF file from the home screen',
        'Connect Firebase in .env.local for internet-wide school assemblies',
        'Deploy with Docker (includes LibreOffice + Noto Sans CJK TC fonts)',
      ],
      accent: [0.15, 0.39, 0.92],
      bg: [0.06, 0.09, 0.16],
      dark: true,
    },
  ];

  slides.forEach((s, index) => {
    const page = pdfDoc.addPage([W, H]);
    const bgColor = rgb(s.bg[0], s.bg[1], s.bg[2]);
    const accentColor = rgb(s.accent[0], s.accent[1], s.accent[2]);
    const textPrimary = s.dark ? rgb(0.96, 0.98, 1) : rgb(0.06, 0.09, 0.16);
    const textSecondary = s.dark ? rgb(0.71, 0.78, 0.88) : rgb(0.32, 0.38, 0.48);

    // Background fill
    page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: bgColor });

    // Top accent bar
    page.drawRectangle({ x: 0, y: H - 10, width: W, height: 10, color: accentColor });

    // Subtle decorative geometric card on right
    page.drawCircle({
      x: W - 90,
      y: 95,
      size: 135,
      color: accentColor,
      opacity: s.dark ? 0.14 : 0.07,
    });
    page.drawCircle({
      x: W - 30,
      y: H - 80,
      size: 90,
      color: accentColor,
      opacity: s.dark ? 0.1 : 0.05,
    });

    // Badge
    page.drawText(s.badge, {
      x: 64,
      y: H - 72,
      size: 12,
      font: fontBold,
      color: accentColor,
    });

    // Title
    page.drawText(s.title, {
      x: 64,
      y: H - 130,
      size: 34,
      font: fontBold,
      color: textPrimary,
    });

    // Subtitle
    page.drawText(s.subtitle, {
      x: 64,
      y: H - 168,
      size: 16,
      font: fontRegular,
      color: textSecondary,
    });

    // Divider line
    page.drawRectangle({
      x: 64,
      y: H - 194,
      width: 120,
      height: 4,
      color: accentColor,
    });

    // Bullets inside clean cards
    s.bullets.forEach((bullet, bIdx) => {
      const cardY = H - 266 - bIdx * 64;
      page.drawRectangle({
        x: 64,
        y: cardY,
        width: W - 128,
        height: 48,
        color: s.dark ? rgb(0.11, 0.16, 0.27) : rgb(1, 1, 1),
        borderColor: s.dark ? rgb(0.2, 0.27, 0.4) : rgb(0.88, 0.91, 0.95),
        borderWidth: 1,
      });
      page.drawRectangle({
        x: 64,
        y: cardY,
        width: 6,
        height: 48,
        color: accentColor,
      });
      page.drawText(bullet, {
        x: 86,
        y: cardY + 17,
        size: 16,
        font: fontRegular,
        color: textPrimary,
      });
    });

    // Footer
    page.drawText('SyncCast EDU  •  Sample Interactive Deck', {
      x: 64,
      y: 28,
      size: 11,
      font: fontRegular,
      color: textSecondary,
    });
    page.drawText(`${index + 1} / ${slides.length}`, {
      x: W - 96,
      y: 28,
      size: 12,
      font: fontBold,
      color: accentColor,
    });
  });

  const pdfBytes = await pdfDoc.save();
  const speakerNotes: Record<string, string> = {
    '1': '【開場提示】歡迎各位老師與同學！請點擊右上角「分享 / QR Code」，讓現場夥伴用手機掃碼加入，或新開一個瀏覽器分頁實測即時同步效果。',
    '2': '【互動示範】現在可以切換到「雷射筆」在預覽畫面上滑動，再切換「畫筆標註」選擇紅、黃螢光或藍色畫重點，最後點「清除筆跡」還原畫面。',
    '3': '【課堂節奏】可點擊「專注模式」讓全場觀眾螢幕出現「請將目光移向講台」，或切換「允許觀眾自由回顧頁面」測試觀眾端自由翻頁與回到講者頁面的按鈕。',
    '4': '【快問快答示範】請點擊下方「隨堂快問快答」發起 A/B/C/D 單選題，觀察觀眾端自動彈出投票視窗，以及大螢幕即時更新長條圖！',
    '5': '【提問牆示範】請觀眾點擊「👍 讚 / 💡 懂了 / ❓ 有疑問」測試漂浮泡泡，並在提問牆送出問題後，從講者端點選「投影此問題」讓全場看見。',
    '6': '【結尾收斂】最後可開啟「開放下載簡報 PDF」，讓觀眾直接下載本份簡報檔案。別忘了看看右上角簡報計時器的時間掌控喔！',
  };

  return {
    buffer: Buffer.from(pdfBytes),
    totalPages: slides.length,
    speakerNotes,
  };
}
