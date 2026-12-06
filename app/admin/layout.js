import { CompanyProvider } from '@/utils/CompanyContext';

// Sets the theme before first paint so a VIBROZ session does not flash FarSight blue.
// Same lookup order as getStoredCompany(): this tab's choice first, then the last choice.
const themeScript = `try{var v=function(x){return x==='vibroz'||x==='farsight'};var c=sessionStorage.getItem('company');if(!v(c))c=localStorage.getItem('company');if(v(c)){document.documentElement.setAttribute('data-company',c);}}catch(e){}`;

export default function AdminLayout({ children }) {
    return (
        <>
            <script dangerouslySetInnerHTML={{ __html: themeScript }} />
            <CompanyProvider>{children}</CompanyProvider>
        </>
    );
}
