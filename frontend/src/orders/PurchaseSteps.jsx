import { number } from "../storefront/store-api";


export default function PurchaseSteps({ step = 2, paid = false }) {
  return <ol className="buy-steps" aria-label="مراحل خرید">
    {["سبد خرید","تحویل","پرداخت","نتیجه"].map((label,i)=>{
      const done = i+1 < step && (i!==2 || paid);
      return <li key={label} className={done ? "done" : ""} aria-current={step===i+1 ? "step" : undefined}>
        <span aria-hidden="true">{done ? "✓" : number(i+1)}</span>{label}
      </li>;
    })}
  </ol>;
}
