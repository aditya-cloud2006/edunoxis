let rzpLoadPromise = null;

export function loadRazorpayScript() {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  if (!rzpLoadPromise) {
    rzpLoadPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => (window.Razorpay ? resolve(window.Razorpay) : reject(new Error('Razorpay SDK unavailable')));
      script.onerror = () => {
        rzpLoadPromise = null;
        reject(new Error('Could not load Razorpay Checkout'));
      };
      document.head.appendChild(script);
    });
  }
  return rzpLoadPromise;
}

export async function launchFeeCheckout({ client, feeId, studentName, schoolName, description }) {
  const order = await client.post(`/api/v1/student/fees/${feeId}/order`, {});
  const Razorpay = await loadRazorpayScript();

  return new Promise((resolve, reject) => {
    const rzp = new Razorpay({
      key: order.keyId,
      amount: Number(order.amount) * 100,
      currency: order.currency || 'INR',
      name: schoolName || 'Edunoxis School Fee',
      description: description || 'School Fee Payment',
      order_id: order.orderId,
      prefill: { name: studentName || '' },
      theme: { color: '#e11d2e' },
      handler: async (resp) => {
        try {
          const verified = await client.post('/api/v1/student/fees/verify', {
            orderId: resp.razorpay_order_id,
            paymentId: resp.razorpay_payment_id,
            signature: resp.razorpay_signature,
          });
          resolve({ cancelled: false, verified });
        } catch (err) {
          reject(err);
        }
      },
      modal: {
        ondismiss: () => resolve({ cancelled: true }),
      },
    });
    rzp.on('payment.failed', (resp) => {
      reject(new Error(resp?.error?.description || 'Payment failed at gateway'));
    });
    rzp.open();
  });
}
