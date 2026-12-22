Pod::Spec.new do |s|
  s.name           = 'RafiqPdf'
  s.version        = '1.0.0'
  s.summary        = 'Renders PDF pages to images for the Rafiq PDF Mushaf'
  s.description    = 'Renders pages of a local PDF file to JPEG images with Core Graphics.'
  s.author         = ''
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = {
    :ios => '15.1'
  }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  s.source_files = "**/*.{h,m,mm,swift,hpp,cpp}"
end
