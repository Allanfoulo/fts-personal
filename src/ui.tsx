import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  BriefcaseBusiness,
  CalendarCheck,
  CalendarDays,
  CarFront,
  ChartNoAxesColumnIncreasing,
  ChartNoAxesCombined,
  ChartPie,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
  CircleAlert,
  CircleDollarSign,
  Clapperboard,
  Copy,
  CreditCard,
  DatabaseBackup,
  Delete,
  Download,
  Ellipsis,
  Eye,
  EyeOff,
  FolderOpen,
  Goal,
  GraduationCap,
  HeartPulse,
  House,
  Info,
  Laptop,
  Lightbulb,
  LockKeyhole,
  LogOut,
  Music2,
  Pencil,
  PiggyBank,
  Plane,
  Plus,
  RotateCcw,
  Search,
  Settings2,
  Shapes,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Sprout,
  SunMoon,
  Trash2,
  TrendingDown,
  TrendingUp,
  Upload,
  UserRound,
  Wallet,
  X,
  Zap,
} from "lucide-react";
const icons: Record<string, LucideIcon> = {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  BriefcaseBusiness,
  CalendarCheck,
  CalendarDays,
  CarFront,
  ChartNoAxesColumnIncreasing,
  ChartNoAxesCombined,
  ChartPie,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
  CircleAlert,
  CircleDollarSign,
  Clapperboard,
  Copy,
  CreditCard,
  DatabaseBackup,
  Delete,
  Download,
  Ellipsis,
  Eye,
  EyeOff,
  FolderOpen,
  Goal,
  GraduationCap,
  HeartPulse,
  House,
  Info,
  Laptop,
  Lightbulb,
  LockKeyhole,
  LogOut,
  Music2,
  Pencil,
  PiggyBank,
  Plane,
  Plus,
  RotateCcw,
  Search,
  Settings2,
  Shapes,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Sprout,
  SunMoon,
  Trash2,
  TrendingDown,
  TrendingUp,
  Upload,
  UserRound,
  Wallet,
  X,
  Zap,
};
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
export function Icon({
  name,
  size = 20,
  ...props
}: {
  name: string;
  size?: number;
  className?: string;
  strokeWidth?: number;
}) {
  const Component = icons[name] || CircleDollarSign;
  return (
    <Component size={size} strokeWidth={1.75} aria-hidden="true" {...props} />
  );
}
export function BadgeIcon({
  name,
  className = "",
}: {
  name: string;
  className?: string;
}) {
  return (
    <span className={`badge-icon ${className}`}>
      <Icon name={name} />
    </span>
  );
}
export function Progress({
  value,
  warning = false,
}: {
  value: number;
  warning?: boolean;
}) {
  return (
    <div
      className={`progress ${warning ? "warning" : ""}`}
      role="progressbar"
      aria-label="Progress"
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <span style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}
export function Empty({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <BadgeIcon name="Sprout" />
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}
export const accountIcons: Record<string, string> = {
  "Bank account": "Wallet",
  "Cash wallet": "Banknote",
  "Savings account": "PiggyBank",
  "Credit card": "CreditCard",
  "Digital wallet": "Smartphone",
};
