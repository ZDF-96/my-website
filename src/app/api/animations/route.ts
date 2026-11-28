import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

interface AnimationItem {
  title: string;
  category: string;
  link: string;
}

function getVolumeLabel(folderName: string): string {
  const match = folderName.match(/^bi-xiu(\d+)$/i);
  if (!match) return folderName;

  const chineseNumbers = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
  const volumeNumber = Number(match[1]);
  return `必修${chineseNumbers[volumeNumber] ?? match[1]}`;
}

function compareNames(a: string, b: string): number {
  const chapterNumbers: Record<string, number> = {
    一: 1,
    二: 2,
    三: 3,
    四: 4,
    五: 5,
    六: 6,
    七: 7,
    八: 8,
    九: 9,
    十: 10,
  };
  const aChapter = a.match(/^第([一二三四五六七八九十]+)章$/)?.[1];
  const bChapter = b.match(/^第([一二三四五六七八九十]+)章$/)?.[1];
  if (aChapter && bChapter && chapterNumbers[aChapter] !== chapterNumbers[bChapter]) {
    return (chapterNumbers[aChapter] ?? 0) - (chapterNumbers[bChapter] ?? 0);
  }

  return a.localeCompare(b, 'zh-CN', { numeric: true });
}

function getHtmlFiles(
  dir: string,
  animationRoot: string,
  volumeName: string,
  folderParts: string[] = []
): AnimationItem[] {
  let results: AnimationItem[] = [];
  if (!fs.existsSync(dir)) return results;

  const list = fs.readdirSync(dir).sort(compareNames);
  list.forEach((file) => {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);

    if (stat && stat.isDirectory()) {
      results = results.concat(getHtmlFiles(filePath, animationRoot, volumeName, [...folderParts, file]));
    } else {
      if (file.startsWith('.')) return;
      if (file.match(/\.html?$/i)) {
        const relativePath = path.relative(animationRoot, filePath).replace(/\\/g, '/');
        const link = `/html-dong-hua/${relativePath}`;
        const title = file.replace(/\.html?$/i, '').replace(/-/g, ' ');
        const category = [getVolumeLabel(volumeName), ...folderParts].join(' / ');
        results.push({ title, category, link });
      }
    }
  });

  return results;
}

export async function GET() {
  try {
    const animationRoot = path.join(process.cwd(), 'public', 'html-dong-hua');
    const volumeFolders = fs.existsSync(animationRoot)
      ? fs.readdirSync(animationRoot, { withFileTypes: true })
          .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
          .sort((a, b) => {
            const aNumber = Number(a.name.match(/^bi-xiu(\d+)$/i)?.[1]);
            const bNumber = Number(b.name.match(/^bi-xiu(\d+)$/i)?.[1]);
            if (Number.isFinite(aNumber) && Number.isFinite(bNumber)) return aNumber - bNumber;
            return a.name.localeCompare(b.name, 'zh-CN', { numeric: true });
          })
      : [];

    const fileList = volumeFolders.flatMap((folder) =>
      getHtmlFiles(path.join(animationRoot, folder.name), animationRoot, folder.name)
    );
    return NextResponse.json(fileList);
  } catch (error) {
    console.error('读取本地 HTML 目录失败:', error);
    return NextResponse.json({ error: '无法读取本地动画目录' }, { status: 500 });
  }
}
