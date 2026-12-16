export default function Avatar({ user, size = 36 }) {
  const initial = (user?.name || '?').trim().charAt(0).toUpperCase();
  const style = { width: size, height: size };

  return user?.avatar ? (
    <img src={user.avatar} alt="" style={style} className="rounded-full object-cover" />
  ) : (
    <span style={{ ...style, fontSize: size * 0.45 }}
      className="rounded-full bg-accent flex items-center justify-center font-semibold">
      {initial}
    </span>
  );
}