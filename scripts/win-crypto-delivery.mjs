import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';

export const baseline = '6b18446e796cff16e7cb2a59';
export const source = execFileSync('git', ['rev-parse', 'HEAD'], {encoding:'utf8'}).trim();

export function delivery() {
  const originals = {
    '/dapp/earn-main/panel-router.js':'1c5e2ccd9e3f3a1bc31d10301effbe25dbaf98da',
    '/dapp/panel-router.js':'259bb794a8ce29c899bfdfe12b3a700414417198',
    '/dapp/canopy-dash/challenge-entry.mjs':'26c6acdd406a8b63f40f83e0276a26032bc35443',
    ...JSON.parse(readFileSync('docs/canopy-dash-badges-release-20261208.json')).changedFiles
  };
  const paths = [
    '/dapp/earn-main/panel-router.js','/dapp/panel-router.js',
    ...['challenge-entry.mjs','index.html','game.mjs','game.css','badges.mjs','badges.css',
      'dash-starter.webp','dash-sprinter-medal.webp','dash-finisher.webp','dash-sprinter.webp'
    ].map(name => '/dapp/canopy-dash/' + name)
  ];
  return paths.map(path => {
    const bytes = readFileSync('.' + path);
    return {path, bytes, previous:originals[path], next:createHash('sha1').update(bytes).digest('hex')};
  });
}
