import multer from 'multer';
const uploadMaterial = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 50 * 1024 * 1024,
        files: 1
    }
});
export default uploadMaterial;
