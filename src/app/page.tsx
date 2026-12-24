import { MarketingPage } from '../features/marketing/marketing-page'
import { BootScreen } from '../ui/boot-screen'

// Public marketing page. The dashboard lives at /dashboard.
export default function Home() {
  return (
    <>
      <MarketingPage />
      <BootScreen />
    </>
  )
}
