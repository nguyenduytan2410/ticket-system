import axios from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api';

const api = axios.create({
  baseURL,
  timeout: 10000,
});

// Normalize error shapes so callers can always read err.message / err.statusCode,
// regardless of whether it's a server error envelope, a timeout, or a network drop.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response) {
      return Promise.reject({
        statusCode: error.response.status,
        message: error.response.data?.message || 'Đã có lỗi xảy ra',
        details: error.response.data?.details,
      });
    }
    if (error.code === 'ECONNABORTED') {
      return Promise.reject({ statusCode: 0, message: 'Server phản hồi chậm, vui lòng thử lại' });
    }
    return Promise.reject({ statusCode: 0, message: 'Không thể kết nối tới server' });
  }
);

function setAdminToken(token) {
  if (token) {
    api.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common.Authorization;
  }
}

export { api, setAdminToken };
