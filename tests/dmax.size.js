const assert = require('assert');
const fs = require('fs');
const path = require('path');

function measure(filePath) {
  const source = fs.readFileSync(filePath, 'utf8').replace(/\r\n/g, '\n');
  const lineParts = source.split(/\r?\n/);
  if (lineParts[lineParts.length - 1] === '') lineParts.pop(); // keep real blank lines, ignore split's trailing empty item
  return { lines: lineParts.length, bytes: Buffer.byteLength(source, 'utf8') };
}

const dmaxPath = path.join(__dirname, '..', 'dmax.js');
const limitsPath = path.join(__dirname, 'dmax.size.limits.json');
const { lines, bytes } = measure(dmaxPath);
const limits = Object.freeze(JSON.parse(fs.readFileSync(limitsPath, 'utf8')));

// This guard keeps dmax.js honest about code creep: new behavior should ideally
// come from refactors, syntax sugar, and reorganizing existing code so the file
// stays smaller over time without trading away performance or simplicity. When
// dmax.js gets smaller, this test tightens the tracked JSON limits for the next run.

assert.ok(lines <= limits.lines, `dmax.js lines grew from ${limits.lines} to ${lines}`);
assert.ok(bytes <= limits.bytes, `dmax.js bytes grew from ${limits.bytes} to ${bytes}`);

if (lines < limits.lines || bytes < limits.bytes) {
  const nextLimits = { lines: Math.min(lines, limits.lines), bytes: Math.min(bytes, limits.bytes) };
  fs.writeFileSync(limitsPath, `${JSON.stringify(nextLimits, null, 2)}\n`);
  console.log(`Updated dmax.js limits to ${nextLimits.lines} lines and ${nextLimits.bytes} bytes.`);
}

console.log(`dmax.js size guard passed (${lines} lines, ${bytes} bytes).`);

const compPath = path.join(__dirname, 'companion.size.limits.json');
if (fs.existsSync(compPath)) {
  const compLimits = JSON.parse(fs.readFileSync(compPath, 'utf8'));
  let tightened = false;
  for (const [file, lim] of Object.entries(compLimits)) {
    const m = measure(path.join(__dirname, '..', file));
    assert.ok(m.lines <= lim.lines, `${file} lines grew from ${lim.lines} to ${m.lines}`);
    assert.ok(m.bytes <= lim.bytes, `${file} bytes grew from ${lim.bytes} to ${m.bytes}`);
    if (m.lines < lim.lines || m.bytes < lim.bytes) {
      compLimits[file] = { lines: Math.min(m.lines, lim.lines), bytes: Math.min(m.bytes, lim.bytes) };
      tightened = true;
    }
    console.log(`${file} size guard passed (${m.lines} lines, ${m.bytes} bytes).`);
  }
  if (tightened) {
    fs.writeFileSync(compPath, `${JSON.stringify(compLimits, null, 2)}\n`);
    console.log('Updated companion.size.limits.json.');
  }
}
