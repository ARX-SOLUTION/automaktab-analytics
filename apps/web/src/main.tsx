import {createRoot} from 'react-dom/client';
import {QueryClientProvider} from '@tanstack/react-query';
import {RouterProvider} from '@tanstack/react-router';
import {queryClient} from './app/query.js';
import {router} from './app/router.js';
const root=document.getElementById('root');if(!root)throw new Error('ROOT_MISSING');createRoot(root).render(<QueryClientProvider client={queryClient}><RouterProvider router={router}/></QueryClientProvider>);
