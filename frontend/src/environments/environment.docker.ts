// Used by the container build (docker-compose.yml): the backend is reached
// through the nginx of the frontend container, on the same host under /api.
export const environment = {
  production: true,
  workspaceStorage: '/api',
  defaultMidiport: 1,
  githubApi: 'https://api.github.com',
  // the website with the werckmeister pages, empty = same domain.
  // Set by the build arg WEBSITE_URL (Dockerfile), e.g. https://werckme.org
  websiteUrl: ''
};
