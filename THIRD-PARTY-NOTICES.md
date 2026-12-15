# QPass — Third-Party Notices / Obavijesti o ovisnostima trećih strana

**QPass v1.2.2** · Autor: Reconnect Dev · datum generiranja: 2026-12-15

QPass koristi open-source softver trećih strana. Ova datoteka navodi sve produkcijske ovisnosti (izravne i tranzitivne) ugrađene u aplikaciju ili njezine pakete, njihove verzije, autore i licencije, te sadrži pune tekstove primjenjivih licenci. Popis je usklađen sa `package.json` i `package-lock.json` (lockfileVersion 3) za izdanje **v1.2.2**.

> Aplikacija QPass sama je licencirana pod **MIT** licencijom (vidi [`LICENSE`](./LICENSE)). Ova obavijest ne mijenja uvjete tih licenci ni vaša prava iz njih.

---

## 1. Izravne produkcijske ovisnosti (`dependencies`)

| Paket | Verzija | Autor / Održavatelj | Licencija | Repozitorij | Uloga u QPassu |
|---|---|---|---|---|---|
| `@noble/ciphers` | 2.5.0 | Paul Miller (https://paulmillr.com) | MIT | https://github.com/paulmillr/noble-ciphers | XChaCha20-Poly1305 AEAD |
| `@noble/post-quantum` | 0.8.0 | Paul Miller (https://paulmillr.com) | MIT | https://github.com/paulmillr/noble-post-quantum | ML-KEM-768 (FIPS 203) |
| `@noble/hashes` | 2.5.0 | Paul Miller (https://paulmillr.com) | MIT | https://github.com/paulmillr/noble-hashes | Tranzitivna ovisnost `@noble/post-quantum` |
| `@noble/curves` | 2.5.0 | Paul Miller (https://paulmillr.com) | MIT | https://github.com/paulmillr/noble-curves | Tranzitivna ovisnost `@noble/post-quantum` |
| `hash-wasm` | 4.13.0 | Dani Biró (https://danibiro.com) | MIT | https://github.com/Daninet/hash-wasm | Argon2id KDF |
| `jsqr` | 1.4.0 | Cozmo (Cosmo Wolfe) | Apache-2.0 | https://github.com/cozmo/jsQR | Dekodiranje TOTP QR kodova (lokalno) |
| `zod` | 4.6.7 | Colin McDonnell | MIT | https://github.com/colinhacks/zod | Validacija IPC shema i podataka |
| `react` | 19.3.1 | Meta Platforms, Inc. i suradnici | MIT | https://github.com/react/react | Korisničko sučelje |
| `react-dom` | 19.3.1 | Meta Platforms, Inc. i suradnici | MIT | https://github.com/react/react | Renderer u Electronu |
| `get-windows` | 10.0.0 | Sindre Sorhus | MIT | https://github.com/sindresorhus/get-windows | Detekcija aktivnog prozora za Auto-Type |
| `@nut-tree-fork/libnut-win32` | 2.7.5 | Zachary Williams | Apache-2.0 | https://github.com/nut-tree/nut.js | Windows nativni modul za Tab/Enter u Auto-Typeu |
| `koffi` | 3.5.0 | Niels Martignène (Koromix) | MIT | https://github.com/Koromix/koffi | Windows SendInput za Unicode znakove u Auto-Typeu |

## 2. Radno okruženje i alat za izgradnju (isporučeno u binarnim paketima)

| Paket | Verzija | Autor / Održavatelj | Licencija | Repozitorij | Uloga |
|---|---|---|---|---|---|
| `electron` | 45.7.0 | Electron Community / OpenJS Foundation | MIT | https://github.com/electron/electron | Desktop runtime (Chromium + Node.js) ugrađen u `.exe` / `.msix` |
| `vite` | 8.4.2 | Evan You i suradnici | MIT | https://github.com/vitejs/vite | Alat za izgradnju renderer/preload paketa |
| `@vitejs/plugin-react` | 6.3.1 | Evan You i suradnici | MIT | https://github.com/vitejs/vite-plugin-react | Vite plugin za React (build) |
| `typescript` | 7.0.2 | Microsoft Corp. | Apache-2.0 | https://github.com/microsoft/TypeScript | Kompajler (build) |
| `electron-builder` | 26.18.0 | Loopline Systems / electron-builder suradnici | MIT | https://github.com/electron-userland/electron-builder | Pakiranje Portable / NSIS / MSIX (build) |
| `tsx` | 4.23.15 | esbuild-kit / privatenumber | MIT | https://github.com/privatenumber/tsx | Pokretanje testova (build/test) |
| `concurrently` | 10.1.0 | Kimmo Brunfeldt i suradnici | MIT | https://github.com/open-cli-tools/concurrently | Razvojni skript (build/test) |
| `wait-on` | 9.5.1 | Jeffrey Zhao i suradnici | MIT | https://github.com/jeffbski/wait-on | Razvojni skript (build/test) |
| `@types/node` | 26.6.12 | DefinitelyTyped suradnici | MIT | https://github.com/DefinitelyTyped/DefinitelyTyped | Tipovi (samo razvoj) |
| `@types/react` | 19.3.3 | DefinitelyTyped suradnici | MIT | https://github.com/DefinitelyTyped/DefinitelyTyped | Tipovi (samo razvoj) |
| `@types/react-dom` | 19.3.0 | DefinitelyTyped suradnici | MIT | https://github.com/DefinitelyTyped/DefinitelyTyped | Tipovi (samo razvoj) |

Napomena: Electron ugrađuje vlastite komponente otvorenog koda (Chromium, Node.js, V8, itd.). Njihove licencije i obavijesti dostupne su u datoteci `LICENSES.chromium.html` unutar instalacijskog direktorija Electrona, odnosno u službenom izdanju Electrona za verziju 45.7.0.

## 3. Ključne tranzitivne produkcijske ovisnosti

| Paket | Verzija | Licencija | Napomena |
|---|---|---|---|
| `scheduler` | 0.28.0 | MIT | React scheduler |
| `bindings`, `file-uri-to-path` | 1.5.0 / 1.0.0 | MIT | Učitavanje nativnog modula `@nut-tree-fork/libnut-win32` |
| `@koromix/koffi-win32-x64` | 3.5.0 | MIT | Platformski binarni dodatak za `koffi` (Windows x64) |
| `debug`, `ms` | 4.4.3 / 2.1.3 | MIT | Pomoćne ovisnosti |
| `agent-base`, `https-proxy-agent` | 7.1.4 / 7.0.6 | MIT | Tranzitivno kroz `get-windows` |
| `@mapbox/node-pre-gyp`, `node-gyp`, `node-addon-api`, `tar` | 2.0.3 / 13.2.0 / 8.9.2 / 7.5.24 | BSD-3-Clause / MIT / MIT / BlueOak-1.0.0 | Instalacijski lanac `get-windows` (prebuilt nativni modul; ne izvršava se u runtimeu) |
| `tinyglobby`, `fdir`, `picomatch`, `minizlib`, `@isaacs/fs-minipass`, `chownr`, `minipass`, `semver`, `yallist`, `detect-libc`, `exponential-backoff`, `graceful-fs` | različite | MIT / ISC / BlueOak-1.0.0 | Pomoćne ovisnosti instalacijskog lanca `get-windows` |

## 4. Potpuni popis produkcijskih paketa po licenciji

Popis obuhvaća sve pakete iz `package-lock.json` koji nisu označeni kao `dev` ni `optional` (32 paketa). Nazivi su navedeni u obliku `paket@verzija`.

### MIT (21)

`@noble/ciphers@2.5.0`, `@noble/curves@2.5.0`, `@noble/hashes@2.5.0`, `@noble/post-quantum@0.8.0`, `agent-base@7.1.4`, `bindings@1.5.0`, `debug@4.4.3`, `fdir@6.5.0`, `file-uri-to-path@1.0.0`, `get-windows@10.0.0`, `hash-wasm@4.13.0`, `https-proxy-agent@7.0.6`, `koffi@3.5.0`, `minizlib@3.1.0`, `ms@2.1.3`, `picomatch@4.0.7`, `react-dom@19.3.1`, `react@19.3.1`, `scheduler@0.28.0`, `tinyglobby@0.2.17`, `zod@4.6.7`

### Apache-2.0 (4)

`@nut-tree-fork/libnut-win32@2.7.5`, `detect-libc@2.1.2`, `exponential-backoff@3.1.3`, `jsqr@1.4.0`

### ISC (2)

`@isaacs/fs-minipass@4.0.1`, `semver@7.8.6`

### BlueOak-1.0.0 (5)

`chownr@3.0.0`, `graceful-fs@4.2.12`, `minipass@7.1.3`, `tar/node_modules/yallist@5.0.0`, `tar@7.5.24`

> Napomena o neobveznim (optional) paketima: `package-lock.json` sadrži i neobvezne platformski specifične pomoćne pakete (npr. `@koromix/koffi-*`, `node-gyp`, `node-pre-gyp`, `tar`, `node-addon-api`, `undici`, `nopt`, `abbrev`, `which`, `proc-log`, `consola`, `@nut-tree-fork/node-mac-permissions` i sl.) koji se koriste isključivo pri instalaciji/izgradnji nativnih modula, a ne izvršavaju se u produkcijskom runtimeu. Njihove licencije su MIT, ISC, BSD-2-Clause, BSD-3-Clause i BlueOak-1.0.0; potpuni popis s verzijama dostupan je u `package-lock.json`.

---

## 5. Puni tekstovi licencija

### MIT License

```text
MIT License

Copyright (c) <year> <copyright holders>

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### Apache License 2.0

```text
                                 Apache License
                           Version 2.0, January 2004
                        http://www.apache.org/licenses/

   TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

   1. Definitions.

      "License" shall mean the terms and conditions for use, reproduction,
      and distribution as defined by Sections 1 through 9 of this document.

      "Licensor" shall mean the copyright owner or entity authorized by
      the copyright owner that is granting the License.

      "Legal Entity" shall mean the union of the acting entity and all
      other entities that control, are controlled by, or are under common
      control with that entity. For the purposes of this definition,
      "control" means (i) the power, direct or indirect, to cause the
      direction or management of such entity, whether by contract or
      otherwise, or (ii) ownership of fifty percent (50%) or more of the
      outstanding shares, or (iii) beneficial ownership of such entity.

      "You" (or "Your") shall mean an individual or Legal Entity
      exercising permissions granted by this License.

      "Source" form shall mean the preferred form for making modifications,
      including but not limited to software source code, documentation
      source, and configuration files.

      "Object" form shall mean any form resulting from mechanical
      transformation or translation of a Source form, including but
      not limited to compiled object code, generated documentation,
      and conversions to other media types.

      "Work" shall mean the work of authorship, whether in Source or
      Object form, made available under the License, as indicated by a
      copyright notice that is included in or attached to the work
      (an example is provided in the Appendix below).

      "Derivative Works" shall mean any work, whether in Source or Object
      form, that is based on (or derived from) the Work and for which the
      editorial revisions, annotations, elaborations, or other modifications
      represent, as a whole, an original work of authorship. For the purposes
      of this License, Derivative Works shall not include works that remain
      separable from, or merely link (or bind by name) to the interfaces of,
      the Work and Derivative Works thereof.

      "Contribution" shall mean any work of authorship, including
      the original version of the Work and any modifications or additions
      to that Work or Derivative Works thereof, that is intentionally
      submitted to Licensor for inclusion in the Work by the copyright owner
      or by an individual or Legal Entity authorized to submit on behalf of
      the copyright owner. For the purposes of this definition, "submitted"
      means any form of electronic, verbal, or written communication sent
      to the Licensor or its representatives, including but not limited to
      communication on electronic mailing lists, source code control systems,
      and issue tracking systems that are managed by, or on behalf of, the
      Licensor for the purpose of discussing and improving the Work, but
      excluding communication that is conspicuously marked or otherwise
      designated in writing by the copyright owner as "Not a Contribution."

      "Contributor" shall mean Licensor and any individual or Legal Entity
      on behalf of whom a Contribution has been received by Licensor and
      subsequently incorporated within the Work.

   2. Grant of Copyright License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      copyright license to reproduce, prepare Derivative Works of,
      publicly display, publicly perform, sublicense, and distribute the
      Work and such Derivative Works in Source or Object form.

   3. Grant of Patent License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      (except as stated in this section) patent license to make, have made,
      use, offer to sell, sell, import, and otherwise transfer the Work,
      where such license applies only to those patent claims licensable
      by such Contributor that are necessarily infringed by their
      Contribution(s) alone or by combination of their Contribution(s)
      with the Work to which such Contribution(s) was submitted. If You
      institute patent litigation against any entity (including a
      cross-claim or counterclaim in a lawsuit) alleging that the Work
      or a Contribution incorporated within the Work constitutes direct
      or contributory patent infringement, then any patent licenses
      granted to You under this License for that Work shall terminate
      as of the date such litigation is filed.

   4. Redistribution. You may reproduce and distribute copies of the
      Work or Derivative Works thereof in any medium, with or without
      modifications, and in Source or Object form, provided that You
      meet the following conditions:

      (a) You must give any other recipients of the Work or
          Derivative Works a copy of this License; and

      (b) You must cause any modified files to carry prominent notices
          stating that You changed the files; and

      (c) You must retain, in the Source form of any Derivative Works
          that You distribute, all copyright, patent, trademark, and
          attribution notices from the Source form of the Work,
          excluding those notices that do not pertain to any part of
          the Derivative Works; and

      (d) If the Work includes a "NOTICE" text file as part of its
          distribution, then any Derivative Works that You distribute must
          include a readable copy of the attribution notices contained
          within such NOTICE file, excluding those notices that do not
          pertain to any part of the Derivative Works, in at least one
          of the following places: within a NOTICE text file distributed
          as part of the Derivative Works; within the Source form or
          documentation, if provided along with the Derivative Works; or,
          within a display generated by the Derivative Works, if and
          wherever such third-party notices normally appear. The contents
          of the NOTICE file are for informational purposes only and
          do not modify the License. You may add Your own attribution
          notices within Derivative Works that You distribute, alongside
          or as an addendum to the NOTICE text from the Work, provided
          that such additional attribution notices cannot be construed
          as modifying the License.

      You may add Your own copyright statement to Your modifications and
      may provide additional or different license terms and conditions
      for use, reproduction, or distribution of Your modifications, or
      for any such Derivative Works as a whole, provided Your use,
      reproduction, and distribution of the Work otherwise complies with
      the conditions stated in this License.

   5. Submission of Contributions. Unless You explicitly state otherwise,
      any Contribution intentionally submitted for inclusion in the Work
      by You to the Licensor shall be under the terms and conditions of
      this License, without any additional terms or conditions.
      Notwithstanding the above, nothing herein shall supersede or modify
      the terms of any separate license agreement you may have executed
      with Licensor regarding such Contributions.

   6. Trademarks. This License does not grant permission to use the trade
      names, trademarks, service marks, or product names of the Licensor,
      except as required for reasonable and customary use in describing the
      origin of the Work and reproducing the content of the NOTICE file.

   7. Disclaimer of Warranty. Unless required by applicable law or
      agreed to in writing, Licensor provides the Work (and each
      Contributor provides its Contributions) on an "AS IS" BASIS,
      WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
      implied, including, without limitation, any warranties or conditions
      of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A
      PARTICULAR PURPOSE. You are solely responsible for determining the
      appropriateness of using or redistributing the Work and assume any
      risks associated with Your exercise of permissions under this License.

   8. Limitation of Liability. In no event and under no legal theory,
      whether in tort (including negligence), contract, or otherwise,
      unless required by applicable law (such as deliberate and grossly
      negligent acts) or agreed to in writing, shall any Contributor be
      liable to You for damages, including any direct, indirect, special,
      incidental, or consequential damages of any character arising as a
      result of this License or out of the use or inability to use the
      Work (including but not limited to damages for loss of goodwill,
      work stoppage, computer failure or malfunction, or any and all
      other commercial damages or losses), even if such Contributor
      has been advised of the possibility of such damages.

   9. Accepting Warranty or Additional Liability. While redistributing
      the Work or Derivative Works thereof, You may choose to offer,
      and charge a fee for, acceptance of support, warranty, indemnity,
      or other liability obligations and/or rights consistent with this
      License. However, in accepting such obligations, You may act only
      on Your own behalf and on Your sole responsibility, not on behalf
      of any other Contributor, and only if You agree to indemnify,
      defend, and hold each Contributor harmless for any liability
      incurred by, or claims asserted against, such Contributor by reason
      of your accepting any such warranty or additional liability.

   END OF TERMS AND CONDITIONS

   APPENDIX: How to apply the Apache License to your work.

      To apply the Apache License to your work, attach the following
      boilerplate notice, with the fields enclosed by brackets "[]"
      replaced with your own identifying information. (Don't include
      the brackets!)  The text should be enclosed in the appropriate
      comment syntax for the file format. We also recommend that a
      file or class name and description of purpose be included on the
      same "printed page" as the copyright notice for easier
      identification within third-party archives.

   Copyright [yyyy] [name of copyright owner]

   Licensed under the Apache License, Version 2.0 (the "License");
   you may not use this file except in compliance with the License.
   You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
```

### BSD 2-Clause License

```text
BSD 2-Clause License

Copyright (c) <year>, <copyright holder>
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this
   list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice,
   this list of conditions and the following disclaimer in the documentation
   and/or other materials provided with the distribution.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

### BSD 3-Clause License

```text
BSD 3-Clause License

Copyright (c) <year>, <copyright holder>
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this
   list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice,
   this list of conditions and the following disclaimer in the documentation
   and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its
   contributors may be used to endorse or promote products derived from
   this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

### ISC License

```text
ISC License

Copyright (c) <year>, <copyright holders>

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
```

### Ostale licencije

- **BlueOak-1.0.0** (`graceful-fs@4.2.12`, `sax@1.6.1`): kanonski tekst dostupan na https://blueoakcouncil.org/license/1.0.0
- **(MIT AND Zlib)** (`pako@1.0.11`): tekstovi MIT i zlib licenci u datoteci `LICENSE` paketa `pako`.
- **0BSD** (`tslib@2.9.1`, neobvezna tranzitivna ovisnost alata): tekst dostupan na https://opensource.org/license/0bsd

---

## 6. Napomena o usklađenosti

- Sve produkcijske ovisnosti imaju permisivne licencije kompatibilne s MIT licencijom QPassa.
- Niti jedna produkcijska ovisnost nije licencirana pod GPL/AGPL/SSPL licencijom.
- Autorska prava i tekstovi licenci trećih strana zadržani su u ovom dokumentu; pri redistribuciji izvornog koda ili binarnih paketa QPassa ovaj dokument mora biti priložen.
- Za potpune autorske napomene pojedinog paketa konzultirajte `node_modules/<paket>/LICENSE` odnosno pripadajući repozitorij.

*Ova je obavijest sastavljena automatski iz `package-lock.json` i provjerena ručno za izdanje QPass v1.2.2 (2026-12-15).*
