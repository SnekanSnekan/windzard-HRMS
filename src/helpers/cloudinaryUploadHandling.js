
const CLOUD_NAME = 'dwhhx2vhc';
const UPLOAD_PRESET = 'test-cloudinary-uploads';

export const CloudinaryUploadHandling = async (files) => {
    const uploadedFileUrls = [];

    for (let file of files) {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("upload_preset", UPLOAD_PRESET);
        try {
          dispatch(SetLoading(true))
            const res = await axios.post(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/raw/upload`, formData);
            const fileUrl = res.data['secure_url'];
            uploadedFileUrls.push(fileUrl);
            dispatch(SetLoading(false))
        } catch (error) {
          dispatch(SetLoading(false))
            console.error('Error uploading a file to Cloudinary:', error);
        }
    }
  
    return uploadedFileUrls; // Return the array of URLs so they can be used elsewhere
};
