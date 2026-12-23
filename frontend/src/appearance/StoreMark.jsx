import { useState } from "react";
import { useStoreTheme } from "./theme";

export default function StoreMark() {
  const { logo_url: url } = useStoreTheme();
  const [failed, setFailed] = useState(null);
  return url && failed !== url
    ? <img className="store-mark" src={url} alt="" onError={() => setFailed(url)} />
    : <span aria-hidden="true" className="store-mark" />;
}
