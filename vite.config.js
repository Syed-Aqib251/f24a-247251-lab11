module.exports = async function () {
  const { default: react } = await import("@vitejs/plugin-react");
  return {
    plugins: [react()],
    server: { host: "127.0.0.1", port: 5173, strictPort: true }
  };
};
