import { getActivePaymentMethods } from '@/app/actions/payment-methods'
import { getPOSProducts } from '@/app/actions/pos'
import POSClient from '@/app/pos/POSClient'
import { auth } from '@/auth'

export const dynamic = 'force-dynamic'

export default async function POSPage() {
  const paymentMethods = await getActivePaymentMethods()
  const session = await auth()
  const user = session?.user
  console.log('POSPage Server User:', user);
  
  // Fetch initial products
  const productData = await getPOSProducts('', 1, 12)

  return (
    <div className="absolute inset-0 z-[100] bg-white dark:bg-zinc-950">
        <POSClient 
          paymentMethods={paymentMethods} 
          user={user} 
          initialData={productData}
        />
    </div>
  )
}
