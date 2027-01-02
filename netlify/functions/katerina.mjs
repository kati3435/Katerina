import {getStore} from '@netlify/blobs';
import {dispatch} from '../dispatch.mjs';
export const config={path:['/','/index.html','/en','/en.html','/sitemap.xml','/api/*','/share/*','/bg/*','/en/*']};
export default (request,context)=>dispatch(request,getStore({name:'katerina-editor',consistency:'strong'}),context.site.id);
