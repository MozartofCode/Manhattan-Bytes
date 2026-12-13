/** Every restaurant has its own address: /r/katzs-delicatessen-lower-east-side */
export const HOME_TITLE = 'Manhattan Bytes';
export const pathFor = (id: string | null) => (id ? `/r/${id}` : '/');
export const idFromPath = (path: string) => path.match(/^\/r\/([a-z0-9-]+)\/?(?:index\.html)?$/)?.[1] ?? null;
