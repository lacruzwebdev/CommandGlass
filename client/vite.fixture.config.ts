import { defineConfig, mergeConfig } from 'vite';
import base from './vite.config';

export default mergeConfig(base, defineConfig({
  plugins: [{
    name: 'controlled-application',
    transformIndexHtml: () => [{tag: 'script', attrs: {type: 'module', src: '/tests/application-fixture.ts'}, injectTo: 'head-prepend'}],
  }],
}));
