import fs from 'fs';
import path from 'path';
import { render, screen, waitFor } from '@testing-library/react';
import App from './App';
import { MemoryRouter } from 'react-router';

// Smoke tests: every route should render without throwing. This is a static
// site, so "doesn't 500" means "doesn't crash while rendering".

const ARTICLES_DIR = path.join(__dirname, '..', 'public', 'articles');
const articleSlugs = fs
  .readdirSync(ARTICLES_DIR)
  .filter((file) => file.endsWith('.json'))
  .map((file) => file.replace(/\.json$/, ''));

const renderAt = (route) =>
  render(
    <MemoryRouter initialEntries={[route]}>
      <App />
    </MemoryRouter>
  );

beforeEach(() => {
  // Serve the real article files from public/ in place of the dev server.
  global.fetch = jest.fn((url) => {
    const file = path.join(__dirname, '..', 'public', url);
    if (!fs.existsSync(file)) {
      return Promise.resolve({ ok: false, statusText: 'Not Found' });
    }
    return Promise.resolve({
      ok: true,
      json: () => Promise.resolve(JSON.parse(fs.readFileSync(file, 'utf8'))),
    });
  });
});

afterEach(() => {
  delete global.fetch;
});

test('renders homepage', () => {
  renderAt('/');
  expect(screen.getByTestId('main-content')).toBeInTheDocument();
});

test.each(['/', '/about', '/donate', '/blog'])('renders %s with content', (route) => {
  renderAt(route);
  expect(screen.getByTestId('main-content')).not.toBeEmptyDOMElement();
});

test('unknown routes render the not-found page', () => {
  renderAt('/this-page-does-not-exist');
  expect(screen.getByTestId('main-content')).not.toBeEmptyDOMElement();
});

test.each(articleSlugs)('blog article %s loads and renders', async (slug) => {
  renderAt(`/blog/${slug}`);
  await waitFor(() =>
    expect(screen.queryByText(/Loading\.\.\./)).not.toBeInTheDocument()
  );
  expect(screen.queryByText(/There was an error/)).not.toBeInTheDocument();
  expect(screen.getByTestId('main-content')).not.toBeEmptyDOMElement();
});
