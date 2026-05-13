import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import ImportPhieu from "./ImportFile";
import PhieuNhapKho from "./PhieuNhapKho";


export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<PhieuNhapKho />} />
        <Route path="/import" element={<ImportPhieu />} />
      </Routes>
      <ToastContainer
        position="top-right"
        autoClose={2500}
        hideProgressBar={false}
        newestOnTop
        closeOnClick
        pauseOnHover
      />
    </BrowserRouter>
  );
}