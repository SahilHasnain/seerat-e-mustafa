const { spawnSync } = require('node:child_process');

const { DEFAULT_PROJECT_ID, getProject, projectIds } = require('../brands');

const [command, ...rest] = process.argv.slice(2);

if (!['start', 'config', 'build'].includes(command)) {
  console.error('Usage: node scripts/project.js <start|config|build> [project-id] [options]');
  console.error(`Projects: ${projectIds.join(', ')}`);
  process.exit(2);
}

const explicitProjectId = rest[0] && projectIds.includes(rest[0]) ? rest[0] : null;
const projectId = explicitProjectId || process.env.APP_PROJECT_ID || DEFAULT_PROJECT_ID;
const args = explicitProjectId ? rest.slice(1) : rest;

if (!projectIds.includes(projectId)) {
  console.error(`Unknown project "${projectId}". Available projects: ${projectIds.join(', ')}`);
  process.exit(2);
}

const brand = getProject(projectId);
if (command === 'build' && !brand.app?.easProjectId) {
  console.error(
    `Project "${projectId}" has no EAS project ID. Set brands/${projectId}/brand.json app.easProjectId before building.`,
  );
  process.exit(2);
}

const executable = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const runner =
  command === 'start'
    ? ['expo', 'start', ...args]
    : command === 'config'
      ? ['expo', 'config', '--json', ...args]
      : ['eas', 'build', ...args];

const result = spawnSync(executable, runner, {
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: {
    ...process.env,
    APP_PROJECT_ID: projectId,
    EXPO_PUBLIC_PROJECT_ID: projectId,
  },
});

process.exit(result.status ?? 1);
