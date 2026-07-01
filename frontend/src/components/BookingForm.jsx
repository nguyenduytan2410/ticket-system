import { useState } from 'react';
import LoadingButton from './LoadingButton';

export default function BookingForm({ onSubmit, disabled }) {
  const [form, setForm] = useState({ buyerName: '', buyerEmail: '', buyerPhone: '' });

  function handleChange(e) {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  }

  const isValid = form.buyerName && form.buyerEmail && form.buyerPhone;

  return (
    <form onSubmit={(e) => e.preventDefault()}>
      <div className="form-group">
        <label>Họ và tên</label>
        <input name="buyerName" value={form.buyerName} onChange={handleChange} disabled={disabled} required />
      </div>
      <div className="form-group">
        <label>Email</label>
        <input
          type="email"
          name="buyerEmail"
          value={form.buyerEmail}
          onChange={handleChange}
          disabled={disabled}
          required
        />
      </div>
      <div className="form-group">
        <label>Số điện thoại</label>
        <input name="buyerPhone" value={form.buyerPhone} onChange={handleChange} disabled={disabled} required />
      </div>
      <LoadingButton disabled={disabled || !isValid} onClick={() => onSubmit(form)}>
        Xác nhận thanh toán
      </LoadingButton>
    </form>
  );
}
