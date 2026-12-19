import { redirect } from 'next/navigation';

// The old account dashboard was replaced by "My Orders".
export default function DashboardPage() {
  redirect('/my-orders');
}
