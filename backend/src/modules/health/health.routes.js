import {Router} from 'express';
import mongoose from 'mongoose';
const router=Router();
router.get('/',(req,res)=>{
  const ready=mongoose.connection.readyState===1;
  res.status(ready?200:503).json({
    success:ready,
    message:ready?'StyleLuxe API is healthy':'Database is not connected',
    data:{api:'up',database:ready?'connected':'disconnected',timestamp:new Date().toISOString()}
  });
});
export default router;
