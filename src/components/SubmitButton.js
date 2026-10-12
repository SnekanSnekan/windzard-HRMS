'use client'
 
import { experimental_useFormStatus as useFormStatus } from 'react-dom'
 
const SubmitButton=({value, ...props})=> {
  const { pending } = useFormStatus()
 
  return (
    <button disabled={pending} {...props}>{pending ? 'Submitting...' : value}</button>
  )
}

export default SubmitButton