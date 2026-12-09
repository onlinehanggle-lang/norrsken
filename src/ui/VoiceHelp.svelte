<script lang="ts">
  // How to get a Swedish voice on a Samsung phone (setup screen and Settings).
  // Chrome on Android binds its text-to-speech engine once per process, so a new engine or
  // newly installed voice only reaches the app after Chrome restarts – hence step 4.
  let { title = 'No Swedish voice?' }: { title?: string } = $props();
</script>

<div class="help glass">
  <b>{title}</b> On your Samsung:
  <ol>
    <li>Open the phone’s Settings and search for <b>Text-to-speech</b>.</li>
    <li>
      If there’s a <b>Preferred engine</b>, choose Google’s <b>Speech Recognition &amp; Synthesis</b> (older name: Speech
      Services by Google).
    </li>
    <li>
      Tap the gear next to it → <b>Install voice data</b> → <b>Swedish</b> (shown in your phone’s language) and download it.
    </li>
    <li>Restart Chrome: Settings → Apps → <b>Chrome</b> → <b>Force stop</b> (or restart the phone).</li>
    <li>Open Norrsken again and tap play.</li>
  </ol>
</div>

<style>
  .help {
    padding: 14px 16px;
    font-size: 15px;
    line-height: 1.55;
  }
  ol {
    margin: 8px 0 0;
    padding-left: 20px;
  }
  li + li {
    margin-top: 4px;
  }
</style>
