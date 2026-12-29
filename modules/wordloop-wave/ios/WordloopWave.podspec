Pod::Spec.new do |s|
  s.name = 'WordloopWave'
  s.version = '1.0.0'
  s.summary = 'Wordloop diagonal cube transition'
  s.author = 'Wordloop'
  s.license = 'MIT'
  s.homepage = 'https://github.com/LIFEMcLaren7/wordloop-app'
  s.source = { :git => s.homepage + '.git' }
  s.platform = :ios, '16.4'
  s.swift_version = '5.9'
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '*.swift'
end
