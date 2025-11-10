/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_RPC_URL: string
  readonly VITE_UV_ADDRESS: string
  readonly VITE_CLIENT_ADDRESS: string
  readonly VITE_REQUEST_ID: string
  readonly VITE_CHAIN_ID: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

interface Window {
  ethereum?: any
}
