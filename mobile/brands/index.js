const fs = require('node:fs');
const path = require('node:path');

const DEFAULT_PROJECT_ID = 'seerat-e-mustafa';
const BRANDS_DIR = __dirname;

const projectIds = fs
  .readdirSync(BRANDS_DIR, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(BRANDS_DIR, entry.name, 'brand.config.js')))
  .map((entry) => entry.name)
  .sort();

function getProject(projectId = DEFAULT_PROJECT_ID) {
  if (!projectIds.includes(projectId)) {
    throw new Error(`Unknown project "${projectId}". Available projects: ${projectIds.join(', ')}`);
  }
  return require(path.join(BRANDS_DIR, projectId, 'brand.config.js'));
}

module.exports = { DEFAULT_PROJECT_ID, getProject, projectIds };
