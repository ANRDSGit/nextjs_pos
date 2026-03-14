import { CartProvider } from '@/app/pos/context/CartContext'

export const dynamic = 'force-dynamic'

export default function POSLayout({ children }: { children: React.ReactNode }) {
  return <CartProvider>{children}</CartProvider>
}
