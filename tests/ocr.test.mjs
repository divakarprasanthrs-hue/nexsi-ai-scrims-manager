import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTsv } from '../public/ocr-client.mjs';
test('OCR words are grouped into lines with bounds and confidence', () => {
  const tsv =
    'level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext\n' +
    '5\t1\t1\t1\t1\t1\t10\t20\t30\t10\t90\tNEXSI\n' +
    '5\t1\t1\t1\t1\t2\t45\t20\t40\t10\t80\tESPORTS\n' +
    '5\t1\t1\t1\t2\t1\t10\t40\t25\t10\t100\tPlayer';
  const lines = parseTsv(tsv);
  assert.equal(lines.length, 2);
  assert.equal(lines[0].text, 'NEXSI ESPORTS');
  assert.equal(lines[0].confidence, 0.85);
  assert.deepEqual(lines[0].box[0], [10, 20]);
  assert.deepEqual(lines[0].box[2], [85, 30]);
});
test('OCR falls back to plain text', () => {
  assert.deepEqual(
    parseTsv('', 'Alpha\nBeta').map((x) => x.text),
    ['Alpha', 'Beta'],
  );
});
