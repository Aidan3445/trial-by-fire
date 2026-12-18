/// <reference types="nativewind/types" />

// Lets TS 6 resolve side-effect stylesheet imports (e.g. `import '~/global.css'`).
declare module '*.css';
