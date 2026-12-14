// jest-dom: thêm matcher như toBeInTheDocument
import '@testing-library/jest-dom';

// Jest 27 của create-react-app thiếu TextEncoder trong jsdom và không đọc được trường "exports"
// của react-router-dom v7. react-router v7 export cùng API, nên trỏ react-router-dom sang đó khi test.
const { TextEncoder, TextDecoder } = require('util');
Object.assign(global, { TextEncoder, TextDecoder });
jest.mock('react-router-dom', () => jest.requireActual('react-router'));
