import { Form, Upload, Button } from 'antd';
import { UploadOutlined } from '@ant-design/icons';
import axios from 'axios';

const FileUploadForm = () => {
  const onFinish = async (values) => {
    const formData = new FormData();
    formData.append('file', values.upload[0].originFileObj);
    console.log("From the file upload", formData);

    try {
       
      const response = await axios.post('/api/uploads', formData);
      console.log('File uploaded:', response.data);
    } catch (error) {
      console.error('Error uploading file:', error);
    }
  };

  return (
    <Form onFinish={onFinish}>
      <Form.Item
        name="upload"
        valuePropName="fileList"
        getValueFromEvent={e => Array.isArray(e) ? e : [e]}
      >
        <Upload.Dragger name="files" beforeUpload={() => false}>
          <p>Click or drag file to this area to upload</p>
          <p><UploadOutlined /> Upload</p>
        </Upload.Dragger>
      </Form.Item>
      <Form.Item>
        <Button type="primary" style={{ background: "#ed4a61" }} htmlType="submit">Submit</Button>
      </Form.Item>
    </Form>
  );
};

export default FileUploadForm;
