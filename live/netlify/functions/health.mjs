export default () => Response.json({
  status: "ok", service: "tanker-card-reader", input: "simulation RGB patches",
}, { headers: { "Cache-Control": "no-store" } });
