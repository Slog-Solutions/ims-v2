import React from 'react'
import {createRoot} from 'react-dom/client'
import './src/index.css'
import {Provider} from 'react-redux'
import {configureStore} from '@reduxjs/toolkit'
import {MemoryRouter} from 'react-router-dom'
import api from './src/api/api.js'

import './src/App.css'
import {useNavigate} from 'react-router-dom'
import {QueryClient, QueryClientProvider} from '@tanstack/react-query'
import {ThemeProvider} from './src/context/ThemeContext.jsx'
import {ToastProvider} from './src/components/layout/Toast.jsx'
import AppRoutes from './src/routes/AppRoutes.jsx'
import ui from './src/store/slices/uiSlice.js'
const item={_id:'1',nomenclature:'Sample Item',ledgerFolio:'AB-100',unitOfIssue:'Nos',minStockLevel:4}
const row={_id:'1',date:'2026-01-01',voucherNo:'V1',boardNo:'B1',type:'receipt',origin:'Here',destination:'There',status:'pending',presidingOfficer:'Officer',disposalStatus:'Pending'}
api.get=async(path)=>["/tasks","/physical-items","/equipment-sets"].includes(path)?{data:{success:true,data:[]}}:({data:{success:true,data:{report:[],users:[],summary:{},recentVouchers:[row],recentCondemnations:[row],items:Array.from({length:12},(_,i)=>({...item,_id:String(i+1)})),inventory:[{item,balance:6}],vouchers:[row],boards:[row],history:[],tasks:[],sets:[]}}})
const user={_id:'test',role:'establishment',fullName:'Representative Long Username',establishmentName:'Representative Long Establishment Name'}
const store=configureStore({reducer:{ui,auth:(s={isAuthenticated:true,user},a)=>a.type==="master"?{isAuthenticated:true,user:{...user,role:"master"}}:a.type=='guest'?{isAuthenticated:false}:s}})
window.master=()=>store.dispatch({type:"master"}); window.guest=()=>store.dispatch({type:'guest'})
function Main(){window.go=useNavigate();return <AppRoutes/>}
createRoot(document.querySelector('#root')).render(<Provider store={store}><QueryClientProvider client={new QueryClient()}><ThemeProvider><ToastProvider><MemoryRouter initialEntries={['/dashboard']}><Main/></MemoryRouter></ToastProvider></ThemeProvider></QueryClientProvider></Provider>)
