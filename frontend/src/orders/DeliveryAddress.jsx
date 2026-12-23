import { useState } from "react";
import { createAddress, getProfile } from "../customerAuth";

const fields = [
  ["recipient_name","نام گیرنده",150],
  ["recipient_phone","موبایل گیرنده",32,"tel"],
  ["province","استان",100],
  ["city","شهر",100],
  ["street_address","خیابان و نشانی کامل",500],
  ["building_number","پلاک",20],
  ["unit","واحد (اختیاری)",20],
  ["postal_code","کد پستی",10,"numeric"],
];

export default function DeliveryAddress({ dialog, onSaved }) {
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [saved,setSaved] = useState(null);
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    setBusy(true);
    setError("");
    let address = saved;
    try {
      if (!address) {
        address = await createAddress(values);
        setSaved(address);
      }
      const profile = await getProfile();
      onSaved(profile, String(address.id));
      setSaved(null);
      dialog.current.close();
      form.reset();
    } catch (e) {
      setError(address ? "نشانی ذخیره شد. برای دریافت دوبارهٔ نشانی‌ها تلاش کنید." : e.message);
    } finally { setBusy(false); }
  }
  return <dialog className="buy-address" ref={dialog} aria-labelledby="new-address" onCancel={e=>{if(busy)e.preventDefault();}}>
    <form onSubmit={submit}>
      <div className="sf-order-panel-header">
        <h2 id="new-address">نشانی جدید</h2>
        <button type="button" className="sf-cart-action" disabled={busy} onClick={()=>dialog.current.close()}>بستن ×</button>
      </div>
      <fieldset disabled={busy || !!saved}>
        {fields.map(([name,label,max,mode])=><label key={name}>{label}
          <input name={name} dir={mode?"ltr":"rtl"} inputMode={mode} maxLength={max} required={name!=="unit"} />
        </label>)}
      </fieldset>
      {error && <p className="sf-order-alert" role="alert">{error}</p>}
      <button className="sf-button" disabled={busy}>{busy?"در حال ذخیره…":error&&saved?"دریافت نشانی‌ها":"ذخیره و انتخاب نشانی"}</button>
    </form>
  </dialog>;
}
