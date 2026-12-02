import {
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { loginUser, registerUser, saveSession } from "../../services/auth";
import { Link, useNavigate } from "react-router-dom";
import GoogleAuthButton from "../../components/GoogleAuthButton";
import {
  Leaf,
  Eye,
  EyeOff,
  Mail,
  Lock,
  User,
  ArrowLeft,
  ShieldCheck,
  Phone,
  MapPin,
  CalendarDays,
  Home,
  Camera,
  CheckCircle2,
  X,
} from "lucide-react";
import "./AuthPage.css";
import "./AuthConfirmation.css";

interface AuthPageProps {
  mode: "login" | "register";
}

function getLocalDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function formatBirthDate(value: string) {
  if (!value) return "-";

  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

function AuthPage({ mode }: AuthPageProps) {
  const isRegister = mode === "register";
  const navigate = useNavigate();

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  const [selectedPhoto, setSelectedPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState("");

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone_number: "",
    address: "",
    place_of_birth: "",
    date_of_birth: "",
    password: "",
    confirmPassword: "",
  });

  const [message, setMessage] = useState("");
  const [messageType, setMessageType] =
    useState<"error" | "success" | "">("");
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!photoPreview) return;

    return () => {
      URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  const handleChange = (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setMessage("");
    setMessageType("");
  };

  const handlePhotoChange = (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!["image/jpeg", "image/png"].includes(file.type)) {
      setMessage("Foto profil harus berformat JPG atau PNG.");
      setMessageType("error");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setMessage("Ukuran foto profil maksimal 5 MB.");
      setMessageType("error");
      event.target.value = "";
      return;
    }

    setSelectedPhoto(file);
    setPhotoPreview(URL.createObjectURL(file));
    setMessage("");
    setMessageType("");
  };

  const validateRegistration = () => {
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (form.name.trim().length < 2) {
      throw new Error("Nama lengkap minimal 2 karakter.");
    }

    if (!emailPattern.test(form.email.trim())) {
      throw new Error("Format email belum benar.");
    }

    if (form.phone_number.trim().length < 8) {
      throw new Error("Nomor handphone minimal 8 karakter.");
    }

    if (form.address.trim().length < 5) {
      throw new Error("Alamat lengkap wajib diisi.");
    }

    if (form.place_of_birth.trim().length < 2) {
      throw new Error("Tempat lahir wajib diisi.");
    }

    if (!form.date_of_birth) {
      throw new Error("Tanggal lahir wajib diisi.");
    }

    if (form.date_of_birth > getLocalDateString()) {
      throw new Error("Tanggal lahir tidak boleh di masa depan.");
    }

    if (form.password.length < 8) {
      throw new Error("Password minimal harus 8 karakter.");
    }

    if (form.password !== form.confirmPassword) {
      throw new Error("Konfirmasi password tidak cocok.");
    }

    if (!selectedPhoto) {
      throw new Error("Foto profil wajib dipilih.");
    }
  };

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    setMessage("");
    setMessageType("");

    if (isRegister) {
      try {
        validateRegistration();
        setShowConfirmation(true);
      } catch (error) {
        setMessage(
          error instanceof Error
            ? error.message
            : "Periksa kembali data pendaftaran."
        );
        setMessageType("error");
      }

      return;
    }

    setIsLoading(true);

    try {
      if (form.password.length < 8) {
        throw new Error("Password minimal harus 8 karakter.");
      }

      const result = await loginUser({
        email: form.email.trim(),
        password: form.password,
      });

      if (!result.data?.token || !result.data?.user) {
        throw new Error("Respons login dari server tidak lengkap.");
      }

      saveSession(result.data.token, result.data.user);

      const role = result.data.user.role?.trim().toLowerCase();

      switch (role) {
        case "warga":
          navigate("/warga/dashboard", { replace: true });
          break;

        case "admin":
          navigate("/admin/dashboard", { replace: true });
          break;

        case "petugas":
          navigate("/petugas/dashboard", { replace: true });
          break;

        default:
          throw new Error("Role akun tidak dikenali.");
      }
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Tidak dapat terhubung ke server.",
      );
      setMessageType("error");
    } finally {
      setIsLoading(false);
    }
  };

  const confirmRegistration = async () => {
    if (!selectedPhoto) {
      setMessage("Foto profil wajib dipilih.");
      setMessageType("error");
      return;
    }

    setIsLoading(true);
    setMessage("");
    setMessageType("");

    try {
      const result = await registerUser({
        name: form.name.trim(),
        email: form.email.trim(),
        phone_number: form.phone_number.trim(),
        address: form.address.trim(),
        place_of_birth: form.place_of_birth.trim(),
        date_of_birth: form.date_of_birth,
        password: form.password,
        photo: selectedPhoto,
      });

      if (!result.success) {
        throw new Error(result.message || "Registrasi gagal.");
      }

      setShowConfirmation(false);
      setShowSuccess(true);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Tidak dapat menyelesaikan registrasi.",
      );
      setMessageType("error");
    } finally {
      setIsLoading(false);
    }
  };

  const returnToHome = () => {
    navigate("/", {
      replace: true,
      state: {
        registrationSuccess: true,
      },
    });
  };

  return (
    <main className="auth-page">
      <section className="auth-visual">
        <Link to="/" className="auth-brand">
          <span className="auth-brand-icon">
            <Leaf size={23} />
          </span>
          <span>CivicMind</span>
        </Link>

        <div className="auth-visual-content">
          <span className="auth-eyebrow">
            SMART COMMUNITY PLATFORM
          </span>

          <h1>
            Bersama membangun
            <br />
            lingkungan yang
            <br />
            <span>lebih baik.</span>
          </h1>

          <p>
            Suarakan masalah di lingkunganmu, pantau perkembangannya,
            dan ikut menciptakan perubahan bersama masyarakat.
          </p>

          <div className="auth-visual-note">
            <ShieldCheck size={21} />
            <span>
              Platform pelaporan masyarakat yang transparan.
            </span>
          </div>
        </div>

        <div className="auth-decoration" aria-hidden="true">
          <div className="auth-circle auth-circle-one" />
          <div className="auth-circle auth-circle-two" />
          <div className="auth-leaf-decoration">
            <Leaf size={120} />
          </div>
        </div>

        <span className="auth-visual-footer">
          CivicMind — Dari warga, untuk lingkungan.
        </span>
      </section>

      <section className="auth-content">
        <div className="auth-form-container">
          <Link to="/" className="auth-back-link">
            <ArrowLeft size={17} />
            Kembali ke beranda
          </Link>

          <div className="auth-heading">
            <span className="auth-section-label">
              {isRegister
                ? "BUAT AKUN BARU"
                : "SELAMAT DATANG KEMBALI"}
            </span>

            <h2>
              {isRegister ? "Daftar akun" : "Masuk ke CivicMind"}
            </h2>

            <p>
              {isRegister
                ? "Lengkapi data diri dan foto profil untuk membuat akun."
                : "Masuk untuk melihat laporan dan aktivitas lingkunganmu."}
            </p>
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>
            {isRegister && (
              <>
                <div className="auth-field">
                  <label htmlFor="name">Nama lengkap</label>
                  <div className="auth-input-wrapper">
                    <User size={18} />
                    <input
                      id="name"
                      name="name"
                      type="text"
                      placeholder="Masukkan nama lengkap"
                      value={form.name}
                      onChange={handleChange}
                      autoComplete="name"
                      required
                    />
                  </div>
                </div>

                <div className="auth-field">
                  <label htmlFor="phone_number">
                    Nomor handphone
                  </label>
                  <div className="auth-input-wrapper">
                    <Phone size={18} />
                    <input
                      id="phone_number"
                      name="phone_number"
                      type="tel"
                      placeholder="Contoh: 081234567890"
                      value={form.phone_number}
                      onChange={handleChange}
                      autoComplete="tel"
                      required
                    />
                  </div>
                </div>

                <div className="auth-field">
                  <label htmlFor="address">Alamat lengkap</label>
                  <div className="auth-input-wrapper">
                    <Home size={18} />
                    <input
                      id="address"
                      name="address"
                      type="text"
                      placeholder="Jalan, RT/RW, desa, kecamatan"
                      value={form.address}
                      onChange={handleChange}
                      autoComplete="street-address"
                      required
                    />
                  </div>
                </div>

                <div className="auth-field">
                  <label htmlFor="place_of_birth">
                    Tempat lahir
                  </label>
                  <div className="auth-input-wrapper">
                    <MapPin size={18} />
                    <input
                      id="place_of_birth"
                      name="place_of_birth"
                      type="text"
                      placeholder="Kota tempat lahir"
                      value={form.place_of_birth}
                      onChange={handleChange}
                      required
                    />
                  </div>
                </div>

                <div className="auth-field">
                  <label htmlFor="date_of_birth">
                    Tanggal lahir
                  </label>
                  <div className="auth-input-wrapper">
                    <CalendarDays size={18} />
                    <input
                      id="date_of_birth"
                      name="date_of_birth"
                      type="date"
                      value={form.date_of_birth}
                      onChange={handleChange}
                      max={getLocalDateString()}
                      required
                    />
                  </div>
                </div>

                <div className="auth-field">
                  <label htmlFor="register-photo">
                    Foto profil <span className="auth-required">*</span>
                  </label>

                  <label
                    className="auth-photo-picker"
                    htmlFor="register-photo"
                  >
                    {photoPreview ? (
                      <img
                        src={photoPreview}
                        alt="Preview foto profil"
                        className="auth-photo-preview"
                      />
                    ) : (
                      <span className="auth-photo-placeholder">
                        <Camera size={25} />
                        <strong>Pilih foto profil</strong>
                        <small>JPG atau PNG, maksimal 5 MB</small>
                      </span>
                    )}
                  </label>

                  <input
                    id="register-photo"
                    type="file"
                    accept="image/jpeg,image/png"
                    onChange={handlePhotoChange}
                    hidden
                    required={!selectedPhoto}
                  />

                  {selectedPhoto && (
                    <span className="auth-photo-selected">
                      <CheckCircle2 size={14} />
                      {selectedPhoto.name}
                    </span>
                  )}
                </div>
              </>
            )}

            <div className="auth-field">
              <label htmlFor="email">Alamat email</label>
              <div className="auth-input-wrapper">
                <Mail size={18} />
                <input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="nama@email.com"
                  value={form.email}
                  onChange={handleChange}
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div className="auth-field">
              <label htmlFor="password">Password</label>
              <div className="auth-input-wrapper">
                <Lock size={18} />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Minimal 8 karakter"
                  value={form.password}
                  onChange={handleChange}
                  autoComplete={
                    isRegister ? "new-password" : "current-password"
                  }
                  required
                />

                <button
                  type="button"
                  className="auth-password-toggle"
                  onClick={() => setShowPassword(previous => !previous)}
                  aria-label={
                    showPassword
                      ? "Sembunyikan password"
                      : "Tampilkan password"
                  }
                >
                  {showPassword
                    ? <EyeOff size={18} />
                    : <Eye size={18} />}
                </button>
              </div>
            </div>

            {isRegister && (
              <div className="auth-field">
                <label htmlFor="confirmPassword">
                  Konfirmasi password
                </label>
                <div className="auth-input-wrapper">
                  <Lock size={18} />
                  <input
                    id="confirmPassword"
                    name="confirmPassword"
                    type={showPassword ? "text" : "password"}
                    placeholder="Ulangi password"
                    value={form.confirmPassword}
                    onChange={handleChange}
                    autoComplete="new-password"
                    required
                  />
                </div>
              </div>
            )}

            {message && (
              <div
                className={`auth-message auth-message-${messageType}`}
                role="alert"
              >
                {message}
              </div>
            )}

            <button
              type="submit"
              className="auth-submit"
              disabled={isLoading}
            >
              {isLoading
                ? "Memproses..."
                : isRegister
                  ? "Buat Akun"
                  : "Masuk"}
            </button>
          </form>

          {/* Tombol autentikasi Google */}
          <GoogleAuthButton
            mode={isRegister ? "register" : "login"}
          />

          <div className="auth-switch">
            {isRegister ? (
              <>
                Sudah punya akun?{" "}
                <Link to="/login">Masuk di sini</Link>
              </>
            ) : (
              <>
                Belum punya akun?{" "}
                <Link to="/register">Daftar sekarang</Link>
              </>
            )}
          </div>

          <div className="auth-security">
            <ShieldCheck size={16} />
            <span>
              Data akunmu akan digunakan untuk layanan CivicMind.
            </span>
          </div>
        </div>
      </section>

      {isRegister && showConfirmation && (
        <div className="auth-confirm-overlay">
          <section
            className="auth-confirm-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-confirm-title"
          >
            <div className="auth-confirm-heading">
              <span className="auth-confirm-icon">
                <CheckCircle2 size={25} />
              </span>

              <button
                type="button"
                className="auth-confirm-close"
                aria-label="Tutup konfirmasi"
                disabled={isLoading}
                onClick={() => setShowConfirmation(false)}
              >
                <X size={19} />
              </button>

              <h2 id="auth-confirm-title">
                Apakah data sudah benar?
              </h2>

              <p>
                Periksa kembali seluruh informasi sebelum akun
                CivicMind didaftarkan.
              </p>
            </div>

            <div className="auth-confirm-photo-wrap">
              {photoPreview && (
                <img
                  src={photoPreview}
                  alt="Foto profil yang dipilih"
                  className="auth-confirm-photo"
                />
              )}
            </div>

            <div className="auth-confirm-details">
              <div>
                <span>Nama lengkap</span>
                <strong>{form.name || "-"}</strong>
              </div>
              <div>
                <span>Nomor handphone</span>
                <strong>{form.phone_number || "-"}</strong>
              </div>
              <div>
                <span>Alamat lengkap</span>
                <strong>{form.address || "-"}</strong>
              </div>
              <div>
                <span>Tempat lahir</span>
                <strong>{form.place_of_birth || "-"}</strong>
              </div>
              <div>
                <span>Tanggal lahir</span>
                <strong>{formatBirthDate(form.date_of_birth)}</strong>
              </div>
              <div>
                <span>Alamat email</span>
                <strong>{form.email || "-"}</strong>
              </div>
              <div>
                <span>Password</span>
                <strong>••••••••</strong>
              </div>
            </div>

            {message && (
              <div
                className="auth-message auth-message-error"
                role="alert"
              >
                {message}
              </div>
            )}

            <div className="auth-confirm-actions">
              <button
                type="button"
                className="auth-confirm-edit"
                disabled={isLoading}
                onClick={() => {
                  setShowConfirmation(false);
                  setMessage("");
                }}
              >
                Periksa kembali
              </button>

              <button
                type="button"
                className="auth-confirm-submit"
                disabled={isLoading}
                onClick={confirmRegistration}
              >
                {isLoading
                  ? "Menyimpan..."
                  : "Ya, data sudah benar"}
              </button>
            </div>
          </section>
        </div>
      )}

      {isRegister && showSuccess && (
        <div className="auth-confirm-overlay">
          <section
            className="auth-success-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-success-title"
          >
            <div className="auth-success-icon">
              <CheckCircle2 size={42} />
            </div>

            <span className="auth-success-eyebrow">
              SELAMAT DATANG DI CIVICMIND
            </span>

            <h2 id="auth-success-title">
              Akun berhasil didaftarkan!
            </h2>

            <p>
              Data dan foto profil kamu berhasil disimpan.
              Sekarang kamu sudah menjadi bagian dari komunitas
              CivicMind.
            </p>

            <button
              type="button"
              className="auth-success-button"
              onClick={returnToHome}
            >
              Kembali ke Beranda
            </button>
          </section>
        </div>
      )}
    </main>
  );
}

export default AuthPage;