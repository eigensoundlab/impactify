// SPDX-License-Identifier: Apache-2.0
// Release metadata must agree: package.json, src/version.js, CITATION.cff, .zenodo.json and the README.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { VERSION } from '../src/version.js';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8'), pkg = JSON.parse(read('package.json')), cff = read('CITATION.cff'), zen = JSON.parse(read('.zenodo.json')), ORCID = '0000-0002-1041-814X';
test('one version everywhere', () => { assert.equal(VERSION, pkg.version); assert.equal(cff.match(/^version:\s*(\S+)/m)[1], pkg.version); assert.match(cff, /^date-released:\s*\d{4}-\d{2}-\d{2}/m); assert.ok(read('CHANGELOG.md').includes(`## [${pkg.version}]`)); });
test('the author and ORCID agree', () => { assert.ok(cff.includes(ORCID)); assert.deepEqual(zen.creators, [{ name: 'Sandner, Daniel', orcid: ORCID }]); assert.ok(pkg.author.includes(ORCID)); assert.ok(read('README.md').includes(ORCID)); });
test('Zenodo takes the version from the release tag', () => { assert.ok(!('version' in zen)); assert.equal(zen.license, 'Apache-2.0'); });
test('the page keeps the tags the offline build replaces', () => { const h = read('index.html'); assert.ok(h.includes('<link rel="stylesheet" href="css/style.css">') && h.includes('<script type="module" src="src/main.js"></script>')); });
test('the DOI for all versions agrees in CITATION.cff and the README', () => {
  const doi = cff.match(/^doi:\s*(\S+)/m)[1]; assert.match(doi, /^10\.5281\/zenodo\.\d+$/); assert.ok(cff.includes(`value: ${doi}`)); assert.ok(read('README.md').includes(`https://doi.org/${doi})`)); assert.ok(!('doi' in zen), 'Zenodo assigns the DOI itself');
});
