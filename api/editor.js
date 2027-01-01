const {authenticate}=require('../lib/editor');
module.exports=async function handler(req,res) {
  res.setHeader('Cache-Control','private, no-store');
  try {
    return await authenticate(req,res,await import('@vercel/blob'));
  } catch(error) {
    if(error.name==='BlobPreconditionFailedError'||/already exists/i.test(error.message))
      return res.status(409).end();
    console.error('Editor unavailable',error.name);
    return res.status(503).end();
  }
};
