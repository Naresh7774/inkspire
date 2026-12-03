import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Info, Sparkles } from 'lucide-react';
import { EditorialShell } from '../components/Layout/EditorialShell';
import { membershipApi } from '../api/services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function MembershipPage() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [plans, setPlans] = useState([]);
  const [statusInfo, setStatusInfo] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const p = await membershipApi.plans();
    setPlans(p || []);
    if (user) {
      const s = await membershipApi.status();
      setStatusInfo(s);
    }
  };

  useEffect(() => {
    load();
  }, [user?.id]);

  const handleSubscribe = async (planCode) => {
    if (!user) {
      navigate('/auth?mode=register');
      return;
    }
    setBusy(true);
    try {
      const res = await membershipApi.subscribe(planCode);
      await refreshUser();
      await load();
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err.friendlyMessage || 'Could not update membership', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    setBusy(true);
    try {
      const res = await membershipApi.cancel();
      await refreshUser();
      await load();
      showToast(res.message, 'info');
    } catch (err) {
      showToast(err.friendlyMessage || 'Could not cancel membership', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <EditorialShell>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-14 space-y-10">
        <div className="text-center max-w-2xl mx-auto space-y-4">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#2A5C45]/10 text-[#2A5C45] text-xs font-semibold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" /> Inkspire Patronage
          </span>
          <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#1A1816]">
            Support thoughtful independent writing.
          </h1>
          <p className="text-base text-[#5C5752]">
            Read Patron-only deep dives without limits while directly sustaining writers you love.
          </p>
        </div>

        <div className="bg-[#FDF0C4]/50 border border-[#E5B94C] rounded-2xl p-4 flex items-start gap-3 text-xs text-[#1A1816] max-w-3xl mx-auto">
          <Info className="w-4 h-4 text-[#B84A2F] shrink-0 mt-0.5" />
          <span>
            <strong>Payment Architecture Mode:</strong> Subscription plans and Patron gating persist in MySQL via a simulated provider (`mock_stripe`). No real credit card or payment gateway is charged.
          </span>
        </div>

        {statusInfo && (
          <div className="max-w-3xl mx-auto bg-[#FFFFFF] border border-[#E6DFD5] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs uppercase font-semibold text-[#8A837C]">Current Membership</p>
              <p className="font-serif text-xl font-semibold capitalize">
                {statusInfo.membership_tier === 'premium' ? 'Inkspire Patron (Active)' : 'Free Reader'}
              </p>
            </div>
            {statusInfo.membership_tier === 'premium' && (
              <button
                type="button"
                disabled={busy}
                onClick={handleCancel}
                className="px-4 py-2 rounded-full border border-[#B84A2F] text-[#B84A2F] text-xs font-semibold hover:bg-[#B84A2F] hover:text-[#FFFFFF] transition-colors"
              >
                Downgrade to Free
              </button>
            )}
          </div>
        )}

        <div className="grid md:grid-cols-3 gap-6">
          {plans.map((plan) => {
            const isPaid = plan.code !== 'free';
            const isCurrent =
              (plan.code === 'free' && user?.membership_tier !== 'premium') ||
              (isPaid && statusInfo?.subscription?.plan_code === plan.code && statusInfo?.subscription?.status === 'active');

            return (
              <div
                key={plan.code}
                className={`rounded-2xl p-7 flex flex-col justify-between gap-6 border ${
                  plan.code === 'annual'
                    ? 'bg-[#1A1816] text-[#FAF8F5] border-[#1A1816] shadow-xl'
                    : 'bg-[#FFFFFF] text-[#1A1816] border-[#E6DFD5]'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-serif text-2xl font-semibold">{plan.name}</h2>
                    {plan.code === 'annual' && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#B84A2F] text-[#FAF8F5] text-[10px] font-bold uppercase">
                        Best Value
                      </span>
                    )}
                  </div>
                  <p className="text-3xl font-serif font-semibold">
                    {plan.price_cents === 0 ? '$0' : `$${(plan.price_cents / 100).toFixed(0)}`}
                    <span className={`text-sm font-sans font-normal ${plan.code === 'annual' ? 'text-[#B7B0A8]' : 'text-[#8A837C]'}`}>
                      {plan.interval === 'forever' ? ' forever' : ` / ${plan.interval}`}
                    </span>
                  </p>
                  <p className={`text-sm ${plan.code === 'annual' ? 'text-[#B7B0A8]' : 'text-[#5C5752]'}`}>
                    {plan.tagline}
                  </p>
                  <ul className="space-y-2.5 pt-2">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-xs">
                        <Check className={`w-4 h-4 shrink-0 ${plan.code === 'annual' ? 'text-[#FDF0C4]' : 'text-[#2A5C45]'}`} />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {isPaid ? (
                  <button
                    type="button"
                    disabled={busy || isCurrent}
                    onClick={() => handleSubscribe(plan.code)}
                    className={`w-full py-2.5 rounded-full text-sm font-semibold transition-colors ${
                      isCurrent
                        ? 'bg-[#2A5C45] text-[#FAF8F5] opacity-80'
                        : plan.code === 'annual'
                        ? 'bg-[#B84A2F] hover:bg-[#9E3C24] text-[#FAF8F5]'
                        : 'bg-[#1A1816] hover:bg-[#B84A2F] text-[#FAF8F5]'
                    }`}
                  >
                    {isCurrent ? 'Current Plan' : 'Become a Patron'}
                  </button>
                ) : (
                  <div className="text-center text-xs font-medium text-[#8A837C] py-2">
                    {isCurrent ? 'Your current tier' : 'Included by default'}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </EditorialShell>
  );
}
