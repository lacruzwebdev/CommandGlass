import { net, protocol } from 'electron';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isApplicationPage, packagedAsset } from './app-origin.ts';

protocol.registerSchemesAsPrivileged([{ scheme: 'commandglass', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

export function servePackagedAssets(directory: string) {
  protocol.handle('commandglass', async request => {
    const asset = packagedAsset(request.url);
    if (!asset || request.method !== 'GET') return new Response(null, { status: 404 });
    const resource = await net.fetch(pathToFileURL(join(directory, asset)).href);
    if (!isApplicationPage(request.url)) return resource;
    const headers = new Headers(resource.headers);
    headers.set('Content-Security-Policy', "default-src 'self'; connect-src commandglass://app/holograms/; img-src 'self' data: https:; style-src 'self' 'unsafe-inline'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'");
    return new Response(resource.body, { status: resource.status, headers });
  });
}
