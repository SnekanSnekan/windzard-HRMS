import './globals.css'
import { Inter } from 'next/font/google'
import ReduxStoreProvider from '../components/ReduxStoreProvider'
import LayoutProvider from  '../components/LayoutProvider.jsx'
import "./../stylesheets/commonClasses.css";
import "./../stylesheets/antdOverride.css";
import "./../stylesheets/layout.css";
import "./../stylesheets/loader.css";



const inter = Inter({ subsets: ['latin'] })

// export const metadata = {
//   title: 'Windzard Technologies Private Limited',
//   description: 'HRMS for Windzard Technologies Private Limited',
// }

export default function RootLayout({ children }) {
  return (
    <ReduxStoreProvider>
   
   
    <LayoutProvider>{children}</LayoutProvider>
   
 
    </ReduxStoreProvider>
  )
}
