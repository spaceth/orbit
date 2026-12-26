import { OrbitViewer } from "@/components/orbit-viewer";

export default function Home() {
  return (
    <>
      <link rel="preload" href="/data/land-mesh.bin" as="fetch" crossOrigin="anonymous" />
      <OrbitViewer />
    </>
  );
}
