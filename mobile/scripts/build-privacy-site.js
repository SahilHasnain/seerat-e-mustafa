const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const brandsRoot = path.join(root, 'brands');
const outputRoot = path.join(root, 'privacy-site');
const template = fs.readFileSync(path.join(root, 'docs/privacy-policy.template.html'), 'utf8');
const esc = (value) => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const ids = fs.readdirSync(brandsRoot).filter((id) => fs.existsSync(path.join(brandsRoot, id, 'brand.json'))).sort();
const brands = ids.map((id) => ({ id, data: JSON.parse(fs.readFileSync(path.join(brandsRoot, id, 'brand.json'), 'utf8')) }));

fs.rmSync(outputRoot, { recursive: true, force: true });
fs.mkdirSync(outputRoot, { recursive: true });
for (const { id, data } of brands) {
  if (!data.privacy?.policyUrl || !data.privacy?.contactEmail) throw new Error(`Missing privacy config for ${id}`);
  const html = template.replaceAll('{{APP_NAME}}', esc(data.app.name)).replaceAll('{{CONTACT_EMAIL}}', esc(data.privacy.contactEmail)).replaceAll('{{POLICY_URL}}', esc(data.privacy.policyUrl));
  const dir = path.join(outputRoot, 'privacy', id);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), html);
}
const links = brands.map(({ id, data }) => `<li><a href="./privacy/${id}/">${esc(data.app.name)}</a></li>`).join('\n');
fs.writeFileSync(path.join(outputRoot, 'index.html'), `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Privacy Policies</title></head><body><main><h1>Privacy Policies</h1><ul>${links}</ul></main></body></html>`);
console.log(`Built ${brands.length} privacy policies in ${outputRoot}`);
