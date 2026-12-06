import { createRoot } from "react-dom/client";
import Page from "../app/page.jsx";
import { DeliveryLog } from "../components/delivery-log.jsx";
import "../app/globals.css";

createRoot(document.getElementById("root")).render(<Page deliveryLog={<DeliveryLog />} />);
