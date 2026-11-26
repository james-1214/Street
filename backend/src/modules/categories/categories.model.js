import mongoose from 'mongoose';
const schema=new mongoose.Schema({name:{type:String,required:true,trim:true,maxlength:100},slug:{type:String,required:true,unique:true,lowercase:true},description:{type:String,default:'',maxlength:1000},image:{url:String,publicId:String},parent:{type:mongoose.Schema.Types.ObjectId,ref:'Category',default:null},sortOrder:{type:Number,default:0},isActive:{type:Boolean,default:true}},{timestamps:true,versionKey:false});
schema.index({isActive:1,sortOrder:1});
export default mongoose.model('Category',schema);
