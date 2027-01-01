/** Fills the paste box on /dev/site. It lives here so Tailwind doesn't read its classes into our CSS. */
export const unsafeExample = `<div class="mx-auto max-w-2xl p-8 bg-[url(https://example.com/track.png)]" onclick="alert('click')">
  <h2 class="text-3xl font-medium" style="color:red">Hello from Maya</h2>
  <script>alert("script")</script>
  <img src="x" onerror="alert('image')">
  <img src="/samples/cup.webp" alt="A cup of coffee" class="mt-4 w-40 rounded-theme">
  <iframe src="https://example.com"></iframe>
  <form action="https://example.com"><p>The words in a form stay.</p><input name="password"></form>
  <p class="mt-4"><a href="java&#10;script:alert('link')">A link that runs code</a></p>
  <p><a href="https://github.com/" class="text-accent underline">A normal link</a></p>
</div>`;
