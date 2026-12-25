import MlkitOcr from 'rn-mlkit-ocr';
import { joinRows, parseReceipt } from '@/domain/parse';

export const readReceipt = async (uri: string) => {
  const { blocks } = await MlkitOcr.recognizeText(uri);
  return parseReceipt(joinRows(blocks.flatMap((b) => b.lines.map((l) => ({ text: l.text, x: l.frame.x, y: l.frame.y, height: l.frame.height })))));
};
