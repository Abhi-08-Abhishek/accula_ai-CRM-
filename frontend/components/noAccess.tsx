export default function NoAccess({ message }: { message?: string }) {
  return (
    <div className="p-8 text-center">
      <div className="text-red-600 font-semibold text-lg">{message || "Access denied"}</div>
      <div className="mt-2 text-sm text-gray-600">If you think this is a mistake, contact your admin.</div>
    </div>
  );
}
